-- Migration: Add photo_near and photo_far columns to defect table
-- Date: 2025-10-11

-- Add photo columns to defect table
ALTER TABLE defect 
ADD COLUMN IF NOT EXISTS photo_near TEXT,
ADD COLUMN IF NOT EXISTS photo_far TEXT;

-- Add comments for documentation
COMMENT ON COLUMN defect.photo_near IS 'Filename/key for near-distance photo';
COMMENT ON COLUMN defect.photo_far IS 'Filename/key for far-distance photo';

