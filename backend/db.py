import os
from getpass import getpass

from sqlalchemy import (
    Boolean, Column, Integer, LargeBinary, MetaData, String, Table, Text, URL, create_engine,
)
from sqlalchemy.dialects.postgresql import JSONB


metadata = MetaData()
projects = Table(
    "projects", metadata,
    Column("id", Integer, primary_key=True),
    Column("slug", String(100)),
    Column("title", String(200)),
    Column("summary", Text),
    Column("published", Boolean),
    Column("details", JSONB(none_as_null=True)),
    Column("draft_content", JSONB(none_as_null=True)),
    Column("revision", Integer),
)
images = Table(
    "project_images", metadata,
    Column("id", String(36), primary_key=True),
    Column("content_type", String(32)),
    Column("data", LargeBinary),
)


def database_url() -> URL:
    return URL.create(
        "postgresql+psycopg",
        username=os.getenv("PORTFOLIO_DB_USER", "portfolio_app"),
        password=os.getenv("PORTFOLIO_DB_PASSWORD") or getpass("Portfolio database password: "),
        host=os.getenv("PORTFOLIO_DB_HOST", "localhost"),
        port=int(os.getenv("PORTFOLIO_DB_PORT", "5432")),
        database=os.getenv("PORTFOLIO_DB_NAME", "developer_portfolio"),
    )


def connect_database():
    return create_engine(database_url(), pool_pre_ping=True)


site_sections = Table(
    "site_sections", metadata,
    Column("key", String(24), primary_key=True),
    Column("live_content", JSONB(none_as_null=True), nullable=False),
    Column("draft_content", JSONB(none_as_null=True)),
    Column("revision", Integer, nullable=False),
)
