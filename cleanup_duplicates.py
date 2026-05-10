from sqlalchemy.orm import Session
from database import SessionLocal
import models

def cleanup_duplicates():
    db: Session = SessionLocal()
    
    unique_docs = {}
    duplicates_to_delete = []

    try:
        documents = db.query(models.Document).all()
        total_scanned = len(documents)
        print(f"Total documents scanned: {total_scanned}")
        
        for doc in documents:
            if doc.content and doc.content.strip():
                key = doc.content.strip()
            else:
                key = f"{doc.filename}_{doc.file_type}"
                
            if key not in unique_docs:
                unique_docs[key] = doc
            else:
                existing_doc = unique_docs[key]
                
                doc_date = doc.created_at
                existing_date = existing_doc.created_at
                
                # Keep latest doc based on created_at natively
                if doc_date and existing_date and doc_date > existing_date:
                    duplicates_to_delete.append(existing_doc.id)
                    unique_docs[key] = doc
                else:
                    duplicates_to_delete.append(doc.id)
                    
        duplicates_found = len(duplicates_to_delete)
        print(f"Number of duplicates found: {duplicates_found}")
        
        if duplicates_to_delete:
            db.query(models.Document).filter(models.Document.id.in_(duplicates_to_delete)).delete(synchronize_session=False)
            db.commit()     
            print(f"Number of records deleted: {duplicates_found}")
        else:
            print("Number of records deleted: 0")
            
    except Exception as e:
        print(f"An error occurred: {e}")
        db.rollback()
    finally:
        db.close()

"""
⚠️ ONE-TIME SCRIPT — DO NOT RUN AGAIN

This script was used to clean duplicate records from the database.

Execution has been intentionally disabled to prevent accidental data loss.

If needed in future:
- Re-enable manually
- Or create a fresh cleanup script

Status: COMPLETED
"""
