# AWS Serverless Student Management Portal

A serverless Student Management Portal built on **AWS** using **S3**, **CloudFront (OAC)**, **API Gateway**, **AWS Lambda (Python)**, **Amazon RDS (MySQL)**, **AWS Secrets Manager**, **Amazon VPC (PrivateLink)**, and **AWS IAM**, with automated 7-day RDS backups and Point-in-Time Recovery (PITR).

![Live Portal Homepage](images/Screenshot%202027-01-01%20124740.png)

---

## Architecture

```text
Browser ──► CloudFront (OAC) ──► Private S3 Bucket (Frontend)
   │
   └──► API Gateway (REST + CORS) ──► Lambda (Private VPC) ──┬──► Private RDS MySQL (3306)
                                                             └──► Secrets Manager (via PrivateLink VPCE)
```

| Service | Role |
| :--- | :--- |
| **Amazon S3 & CloudFront** | Hosts static frontend (`src/`) privately via Origin Access Control (OAC) |
| **Amazon API Gateway** | REST API (`/students`, `/students/{id}`) with Lambda proxy & CORS |
| **AWS Lambda** | Python 3.15 + `boto3` + `pymysql` backend running in private subnets |
| **Amazon RDS (MySQL)** | Private `student_portal` DB (`db.t4g.micro`) with 7-day automated backups & PITR |
| **AWS Secrets Manager** | Stores & auto-rotates DB credentials, accessed via PrivateLink VPC endpoint |
| **Amazon VPC & IAM** | Isolated private subnets, least-privilege security groups, and execution roles |

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/students` | List all students |
| `POST` | `/students` | Register a student (`name`, `email`, `course`) |
| `GET` | `/students/{id}` | Get a student by ID |
| `DELETE` | `/students/{id}` | Delete a student by ID |

---

## Setup Reference

**Database Table (`students`):**
```sql
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    course VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Lambda Environment Variables:** `DB_HOST`, `DB_PORT` (`3306`), `DB_NAME` (`student_portal`), `DB_SECRET_ARN`

---

## Screenshots

### Application Demo
| Student Registration | Student Directory |
| :---: | :---: |
| ![Student Registration](images/Screenshot%202027-01-01%20125801.png) | ![Student Directory](images/Screenshot%202027-01-01%20125913.png) |

### Frontend Hosting & Serverless API
| S3 Origin Bucket | CloudFront Distribution |
| :---: | :---: |
| ![S3 Origin Bucket](images/Screenshot%202027-01-01%20125345.png) | ![CloudFront Distribution](images/Screenshot%202027-01-01%20125540.png) |

| Lambda Function Overview | API Gateway Triggers |
| :---: | :---: |
| ![Lambda Function Overview](images/Screenshot%202027-01-01%20125202.png) | ![API Gateway Triggers](images/Screenshot%202027-01-01%20125256.png) |

### Database, Secrets Manager & Disaster Recovery
| RDS MySQL Instance | Secrets Manager Secret |
| :---: | :---: |
| ![RDS MySQL Instance](images/Screenshot%202027-01-01%20124943.png) | ![Secrets Manager Secret](images/Screenshot%202027-01-01%20125010.png) |

| Secrets Manager Rotation | RDS Automated Backups |
| :---: | :---: |
| ![Secrets Manager Rotation](images/Screenshot%202027-01-01%20125035.png) | ![RDS Automated Backups](images/Screenshot%202027-01-01%20133053.png) |

| Point-in-Time Recovery (PITR) Restore | |
| :---: | :---: |
| ![PITR Restore Test](images/Screenshot%202027-01-01%20133611.png) | |
