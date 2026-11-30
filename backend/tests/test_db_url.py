import pytest

from app.db import DatabaseURLError, normalise_url, redact

GOOD = "postgresql+psycopg://neondb_owner:npg_secret@ep-x.c-5.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
RAW = "postgresql://neondb_owner:npg_secret@ep-x.c-5.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require"


@pytest.mark.parametrize("pasted", [
    RAW,
    "  " + RAW + "\n",
    f'"{RAW}"',
    f"'{RAW}'",
    f"HQ_DATABASE_URL={RAW}",
    f'DATABASE_URL="{RAW}"',
    f"Key:HQ_DATABASE_URL\nHQ_DATABASE_URL={RAW}",          # what was pasted into Render
    RAW.replace("postgresql://", "postgres://"),
])
def test_forgiving_paste(pasted):
    assert normalise_url(pasted) == GOOD


def test_sqlite_untouched():
    assert normalise_url("sqlite:///x.db") == "sqlite:///x.db"


@pytest.mark.parametrize("bad", ["b5ee02e7ece61b82a4b19ef53e4", "postgresql://hostonly/db"])
def test_bad_values_explain_without_password(bad):
    with pytest.raises(DatabaseURLError) as e:
        normalise_url(bad)
    assert "npg_" not in str(e.value)


def test_redact_hides_password():
    assert "npg_secret" not in redact(GOOD) and "****" in redact(GOOD)


def test_unreachable_database_error_hides_password(monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import create_app

    app = create_app("postgresql://u:npg_topsecret@127.0.0.1:1/nope?connect_timeout=2")
    with pytest.raises(RuntimeError) as e:
        with TestClient(app):
            pass
    assert "npg_topsecret" not in str(e.value) and "Could not connect" in str(e.value)
