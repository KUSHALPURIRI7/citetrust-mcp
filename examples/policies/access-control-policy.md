# Access Control Policy

## Authentication

All employees must use multi-factor authentication (MFA) to access email, cloud consoles and source code repositories.
Passwords must be at least 12 characters long and are stored only as salted hashes.

## Access provisioning

Access to production systems is granted on a least-privilege basis and must be approved by the system owner.
- Access rights are reviewed every quarter by the security owner.
- When an employee leaves, their access is removed on or before their last working day.

## Encryption

Customer data is encrypted in transit using TLS 1.2 or higher and encrypted at rest using AES-256.
