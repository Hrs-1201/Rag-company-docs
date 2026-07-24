-- Demo user for local / recruiter demos
-- email: demo@company.com
-- password: demo1234
INSERT INTO users (id, email, password_hash, name)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'demo@company.com',
  '$2b$10$5THvomp27d15a1mHo36SJOtfWNLkAqsEM0dWGT71f8nS2M1nEt2Ta',
  'Demo User'
)
ON CONFLICT (email) DO NOTHING;
