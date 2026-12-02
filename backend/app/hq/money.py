"""The R1 000 000 challenge: a ledger of REAL money earned (and spent) across every department, in Rand.

Only real, received amounts go in (never estimates or projections). Cody and the teams add entries
with the HQ password; the owner sees totals in the HQ (top bar + Vault) and at the 19:00 meeting.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any, Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import Date, DateTime, Float, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from ..db import Base
from . import memory
from .models import utcnow

TZ = ZoneInfo("Africa/Johannesburg")
GOAL_ZAR = 1_000_000.0
START = date(2026, 12, 2)  # the challenge started on 2 Dec 2026
DEADLINE = date(2028, 12, 2)  # two years
DEPARTMENTS = ["YouTube", "TikTok", "Roblox", "Discord", "Affiliate", "Sponsorship", "Stock media", "Merch", "Other"]


class MoneyEntry(Base):
    __tablename__ = "hq_money"

    id: Mapped[int] = mapped_column(primary_key=True)
    day: Mapped[date] = mapped_column(Date)  # SA date the money arrived / was spent
    department: Mapped[str] = mapped_column(String(40))
    amount_zar: Mapped[float] = mapped_column(Float)  # + earned, - spent
    source: Mapped[str] = mapped_column(String(200), default="")  # e.g. "YouTube AdSense payout"
    note: Mapped[str] = mapped_column(Text, default="")  # proof / how it was converted to Rand
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


def entry_dict(e: MoneyEntry) -> dict[str, Any]:
    return {"id": e.id, "day": e.day.isoformat(), "department": e.department, "amount_zar": round(e.amount_zar, 2),
            "source": e.source, "note": e.note, "created_at": e.created_at.isoformat() if e.created_at else None}


def sa_today() -> date:
    return datetime.now(timezone.utc).astimezone(TZ).date()


def summary(db: Session) -> dict[str, Any]:
    rows = list(db.scalars(select(MoneyEntry)))
    today = sa_today()
    month0 = today.replace(day=1)
    total = sum(r.amount_zar for r in rows)
    by_dept: dict[str, float] = {}
    for r in rows:
        by_dept[r.department] = by_dept.get(r.department, 0.0) + r.amount_zar
    days_left = max(0, (DEADLINE - today).days)
    remaining = max(0.0, GOAL_ZAR - total)
    return {
        "goal_zar": GOAL_ZAR, "start": START.isoformat(), "deadline": DEADLINE.isoformat(),
        "total_zar": round(total, 2), "remaining_zar": round(remaining, 2),
        "progress": round(min(1.0, max(0.0, total / GOAL_ZAR)), 6),
        "today_zar": round(sum(r.amount_zar for r in rows if r.day == today), 2),
        "month_zar": round(sum(r.amount_zar for r in rows if r.day >= month0), 2),
        "last_7_days_zar": round(sum(r.amount_zar for r in rows if r.day > today - timedelta(days=7)), 2),
        "days_left": days_left,
        "needed_per_day_zar": round(remaining / days_left, 2) if days_left else remaining,
        "by_department": {k: round(v, 2) for k, v in sorted(by_dept.items(), key=lambda kv: -kv[1])},
        "entries": len(rows),
    }


class MoneyIn(BaseModel):
    day: Optional[date] = None  # default: today in South Africa
    department: str = Field(min_length=1, max_length=40)
    amount_zar: float = Field(description="real Rand received (+) or spent (-); never an estimate")
    source: str = Field(default="", max_length=200)
    note: str = Field(default="", max_length=2000)


router = APIRouter(prefix="/api/hq/money", tags=["money"])


def _db(request: Request):
    db: Session = request.app.state.Session()
    try:
        yield db
    finally:
        db.close()


@router.get("/summary")
def get_summary(db: Session = Depends(_db)):
    """Public progress towards R1 000 000 (totals only; the ledger itself is private)."""
    return summary(db)


@router.get("", dependencies=[Depends(memory.require_access)])
def list_entries(limit: int = 200, db: Session = Depends(_db)):
    rows = db.scalars(select(MoneyEntry).order_by(MoneyEntry.day.desc(), MoneyEntry.id.desc()).limit(min(limit, 1000)))
    return [entry_dict(e) for e in rows]


@router.post("", status_code=201, dependencies=[Depends(memory.require_access)])
def add_entry(body: MoneyIn, db: Session = Depends(_db)):
    if body.amount_zar == 0:
        raise HTTPException(422, "amount_zar must not be 0")
    e = MoneyEntry(day=body.day or sa_today(), department=body.department.strip(), amount_zar=body.amount_zar,
                   source=body.source.strip(), note=body.note.strip())
    db.add(e)
    db.flush()
    sign = "+" if e.amount_zar > 0 else "-"
    memory.remember(db, title=f"Money: {sign}R{abs(e.amount_zar):,.2f} ({e.department})", kind="note",
                    content=f"{e.day.isoformat()} · {e.source} · {e.note}", tags=["money", e.department],
                    source_key=f"money:{e.id}")
    db.commit()
    return entry_dict(e)


@router.delete("/{entry_id}", dependencies=[Depends(memory.require_access)])
def delete_entry(entry_id: int, db: Session = Depends(_db)):
    e = db.get(MoneyEntry, entry_id)
    if e is None:
        raise HTTPException(404, "not found")
    db.delete(e)
    db.commit()
    return {"deleted": entry_id}
