-- Migration: Add join request fields to orders table
-- Run once on the production / dev DB before deploying the new backend build.

ALTER TABLE orders
  ADD COLUMN requested_batch_id VARCHAR(36) NULL AFTER transport_batch_id,
  ADD COLUMN join_status VARCHAR(20) NULL AFTER requested_batch_id;

-- join_status values: NULL (no request), 'pending', 'accepted', 'rejected'
