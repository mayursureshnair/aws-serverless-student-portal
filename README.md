# AWS Serverless Student Management Portal

A cloud-hosted Student Management Portal built on **AWS** using **Amazon S3**, **Amazon CloudFront**, **Amazon API Gateway**, **AWS Lambda**, **Amazon RDS for MySQL**, **AWS Secrets Manager**, **Amazon VPC (PrivateLink)**, and **AWS IAM**.

<img width="1020" height="539" alt="Screenshot 2027-01-01 230724" src="https://github.com/user-attachments/assets/45bede6b-8fdf-4983-baef-5f87cdb7a6bc" />

---

<img width="1020" height="534" alt="Screenshot 2027-01-02 121530" src="https://github.com/user-attachments/assets/a71971e5-edc0-4cff-9941-332348d00e7c" />


---

## Architecture Overview

```text
Browser ──► CloudFront (OAC) ──► Private S3 Bucket (Frontend)
   │
   └──► API Gateway (REST + CORS) ──► Lambda (Private VPC) ──┬──► Private RDS MySQL (3306)
                                                             └──► Secrets Manager (PrivateLink VPCE)
```

---

## 1. Application Features

Users can register new students (name, email, course), view the live student directory, fetch a student by ID, and delete records with confirmation modals and toast feedback.

**Student Registration**

![Student Registration](images/Screenshot%202027-01-01%20125801.png)

**Student Directory**

![Student Directory](images/Screenshot%202027-01-01%20125913.png)

---

## 2. Frontend Hosting (Amazon S3 & CloudFront)

- **Amazon S3 (`student-portal-frontend-mayur2026`):** Stores the static HTML, CSS, JavaScript, and SVG assets with **Block Public Access** enabled.
- **Amazon CloudFront (`student-portal-cdn`):** Serves the frontend globally over HTTPS using **Origin Access Control (OAC)** so the S3 bucket stays completely private.

**S3 Origin Bucket**

![S3 Origin Bucket](images/Screenshot%202027-01-01%20125345.png)

**CloudFront Distribution**

![CloudFront Distribution](images/Screenshot%202027-01-01%20125540.png)

---

## 3. Serverless Backend (API Gateway & AWS Lambda)

- **Amazon API Gateway (`student-portal-api`):** Exposes REST endpoints (`/students` and `/students/{id}`) with CORS (`GET`, `POST`, `DELETE`, `OPTIONS`) and Lambda proxy integration.
- **AWS Lambda (`student-portal-api`):** Runs Python 3.15 with `boto3` and `pymysql` inside two private VPC subnets, validating requests, querying MySQL, and returning structured JSON responses.

| Method | Endpoint | Operation |
| :--- | :--- | :--- |
| `GET` | `/students` | Retrieve all students |
| `POST` | `/students` | Register a student (`name`, `email`, `course`) |
| `GET` | `/students/{id}` | Retrieve a single student by ID |
| `DELETE` | `/students/{id}` | Delete a student record by ID |

**Lambda Function Overview**

![Lambda Function Overview](images/Screenshot%202027-01-01%20125202.png)

**API Gateway Triggers**

![API Gateway Triggers](images/Screenshot%202027-01-01%20125256.png)

---

## 4. Private Database (Amazon RDS MySQL)

- **Amazon RDS (`student-portal-mysql`):** Managed MySQL 8.4.13 (`db.t4g.micro`, encrypted, Single-AZ) deployed inside `student-portal-vpc` with public access disabled.
- **Network Isolation:** The RDS security group (`student-portal-rds-sg`) allows TCP port `3306` inbound **only** from the Lambda security group (`student-portal-lambda-sg`).

```sql
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    course VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

![RDS MySQL Instance](images/Screenshot%202027-01-01%20124943.png)

---

## 5. Security, Secrets Manager & PrivateLink

- **AWS Secrets Manager:** Stores RDS credentials centrally with **daily automatic rotation** enabled—no passwords are hardcoded in Lambda or environment variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_SECRET_ARN`).
- **AWS PrivateLink (Interface VPC Endpoint):** Since Lambda runs in private subnets without a NAT Gateway, an interface VPC endpoint (`com.amazonaws.us-east-1.secretsmanager`) with Private DNS enabled lets Lambda fetch secrets over private AWS networking.
- **AWS IAM:** Lambda's execution role is scoped with `secretsmanager:GetSecretValue` restricted to the specific RDS secret ARN, alongside VPC and CloudWatch Logs permissions.

**Secrets Manager Secret**

![Secrets Manager Secret](images/Screenshot%202027-01-01%20125010.png)

**Automatic Rotation Configuration**

![Secrets Manager Rotation](images/Screenshot%202027-01-01%20125035.png)

---

## 6. VPC & Private Networking

- **Custom VPC (`student-portal-vpc`, `10.0.0.0/16`):** Isolates the backend across two private subnets (`10.0.1.0/24` in `us-east-1a` and `10.0.2.0/24` in `us-east-1b`, required by RDS DB subnet groups even though RDS runs Single-AZ).
- **No Internet Gateway or NAT Gateway:** Lambda only communicates with RDS (already inside the VPC) and Secrets Manager (via PrivateLink), so no public internet route or NAT Gateway is needed.
- **How Services Connect:**
  - **Lambda → RDS (`TCP 3306`):** Connects directly to the private RDS endpoint inside the VPC—no VPC endpoint needed.
  - **Lambda → Secrets Manager (`HTTPS 443`):** Uses an **Interface VPC Endpoint** (`student-portal-secretsmanager-endpoint`, `com.amazonaws.us-east-1.secretsmanager`) with **Private DNS** enabled so `boto3` resolves to private ENIs over AWS PrivateLink.
- **Security Group Boundaries:**
  - `student-portal-lambda-sg`: No inbound rules; outbound allowed to RDS and VPCE.
  - `student-portal-rds-sg`: Allows `TCP 3306` **only** from `student-portal-lambda-sg`.
  - `student-portal-vpce-sg`: Allows `HTTPS 443` **only** from `student-portal-lambda-sg`.

---

## 7. Automated Backups & Point-in-Time Recovery (PITR)

- **Automated Backups:** Enabled on `student-portal-mysql` with a **7-day retention period**.
- **PITR Validation:** Restored a separate test instance (`student-portal-pitr-test`) to the latest restorable time, pointed Lambda's `DB_HOST` to it temporarily, and verified that `GET /students` returned the recovered records.

**RDS Automated Backups**

![RDS Automated Backups](images/Screenshot%202027-01-01%20133053.png)

**PITR Restore Test (`student-portal-pitr-test`)**

![PITR Restore Test](images/Screenshot%202027-01-01%20133611.png)
