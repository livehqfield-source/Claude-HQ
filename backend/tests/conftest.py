import os

import pytest

from app.db import Base, make_engine
from app.main import create_app  # noqa: F401  (registers all tables)


@pytest.fixture()
def db_url():
    """SQLite in memory by default; set HQ_TEST_DATABASE_URL to run against Postgres."""
    url = os.environ.get("HQ_TEST_DATABASE_URL")
    if not url:
        return "sqlite://"
    engine = make_engine(url)
    Base.metadata.drop_all(engine)  # clean slate for each test
    engine.dispose()
    return url
