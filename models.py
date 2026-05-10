from sqlalchemy import Column, Integer, String, Text, DateTime
from datetime import datetime, timezone

from database import Base


class Document(Base):
    """ORM model for the 'documents' table."""

    __tablename__ = "documents"

    id         = Column(Integer, primary_key=True, index=True)
    filename   = Column(String,  nullable=False)
    file_type  = Column(String,  nullable=False)
    file_path  = Column(String,  nullable=True)    # Path to original file (image/pdf)
    content    = Column(Text,    nullable=True)    # Extracted text or user input text
    ocr_data   = Column(Text,    nullable=True)    # Serialized JSON of bounding box coords
    image_summary  = Column(Text,    nullable=True)
    image_tags     = Column(Text,    nullable=True)    # JSON array of tags
    image_features = Column(Text,    nullable=True)    # JSON serialized histogram vector
    face_count     = Column(Integer, nullable=False, default=0)
    image_hash     = Column(String,  nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
