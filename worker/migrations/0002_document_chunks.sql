-- File bytes when R2 is not bound. Each row is one base64 chunk of the upload.

CREATE TABLE document_chunks (
  document_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (document_id, idx)
);
