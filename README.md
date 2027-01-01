# AWS Serverless Student Management Portal

A cloud-hosted Student Management Portal built using Amazon Web Services (AWS), featuring a serverless backend, private relational database, secure credential management, and database disaster recovery.

The project integrates Amazon S3, Amazon CloudFront, Amazon API Gateway, AWS Lambda, Amazon RDS for MySQL, AWS Secrets Manager, Amazon VPC, and AWS IAM to deliver a working web application without managing traditional application servers.

![AWS Serverless Student Management Portal](images/Screenshot%202027-01-01%20124740.png)

---

## 1. Introduction

The AWS Serverless Student Management Portal is a web application that allows users to manage student information through a browser-based interface.

The application supports basic student management operations, including registering new students, viewing registered students, retrieving individual student records, and deleting student records.

The main objective of this project was to build a functional application while gaining practical experience with AWS cloud infrastructure, serverless computing, networking, security, database integration, and disaster recovery.

Instead of deploying the frontend, backend, and database on a single server, the application uses separate AWS services for each responsibility.

The frontend is stored in Amazon S3 and delivered through Amazon CloudFront. Application requests are sent to an Amazon API Gateway REST API, which invokes an AWS Lambda function. Lambda processes the requests and interacts with an Amazon RDS for MySQL database to perform the required operations.

The database is deployed inside a private VPC environment. Database credentials are managed through AWS Secrets Manager, and Lambda accesses Secrets Manager through a private interface VPC endpoint.

Automated RDS backups are also enabled, with a seven-day retention period and Point-in-Time Recovery (PITR) capability.

The result is a working serverless application that demonstrates how multiple AWS services can be integrated to build, secure, and operate a cloud-hosted application.

## 2. Application Functionality

The portal provides a simple interface for managing student records.

### Student Registration

Users can register a student by providing:

- Student name
- Email address
- Course

When a registration request is submitted, the frontend sends a POST request to API Gateway.

API Gateway invokes Lambda, which validates the request and inserts the student information into the MySQL database.

The database automatically generates a unique student ID and records the creation timestamp.

### Student Directory

The application provides a student directory that displays registered students.

When the directory is requested, the frontend sends a GET request to the `/students` endpoint.

Lambda retrieves the student records from RDS and returns them as JSON through API Gateway.

The frontend processes the response and displays the records.

### Retrieve Individual Student

The application supports retrieving a specific student using their unique database ID.

The frontend sends a GET request to:

`/students/{id}`

Lambda extracts the student ID, queries the database, and returns the corresponding record if it exists.

### Delete Student

Users can delete an existing student record.

The frontend sends a DELETE request to:

`/students/{id}`

Lambda identifies the record and executes the corresponding SQL DELETE operation.

The application then returns the result of the operation.

---

## 3. AWS Architecture and Service Integration

The project follows a decoupled serverless architecture.

Each AWS service performs a specific responsibility rather than relying on a single server to handle the entire application.

### 3.1 Amazon S3 – Frontend Storage

Amazon S3 is used to store the static frontend application files.

These files include:

- HTML for the application structure.
- CSS for styling and layout.
- JavaScript for application functionality and backend API communication.

The frontend files are uploaded to a dedicated S3 bucket:

`student-portal-frontend-mayur2026`

The bucket is located in the `us-east-1` Region.

S3 is used as the origin for CloudFront, but the bucket is not intended to be publicly accessible.

**Why S3?**

Since the frontend consists of static files, there is no need to maintain an EC2 instance or traditional web server just to serve HTML, CSS, and JavaScript.

S3 provides managed object storage and integrates directly with CloudFront.

### 3.2 Amazon CloudFront – Content Delivery

Amazon CloudFront acts as the content delivery network for the frontend.

Users access the application through the CloudFront distribution rather than directly accessing the S3 bucket.

Distribution details:

- Distribution name: `student-portal-cdn`
- Distribution ID: `E2CE2V4CW0674G`
- Default root object: `index.html`
- Origin: Amazon S3 REST endpoint
- Origin access: Origin Access Control (OAC)
- HTTPS delivery: Enabled through CloudFront

Application URL:

https://d3vd51stwndy4n.cloudfront.net/

**Origin Access Control**

CloudFront Origin Access Control was configured to secure communication between CloudFront and the S3 origin.

The S3 bucket policy grants the CloudFront service principal permission to retrieve objects from the bucket, restricted to the specific CloudFront distribution ARN.

S3 Block Public Access remains enabled.

This means users can access the frontend through CloudFront without requiring the S3 bucket or its objects to be publicly accessible.

**Why CloudFront?**

CloudFront provides HTTPS delivery, edge caching, and content distribution.

It also allows the S3 origin to remain private while still making the frontend accessible to users.

An important distinction is that CloudFront currently serves the frontend only. The browser's JavaScript communicates directly with API Gateway for backend operations.

### 3.3 Amazon API Gateway – REST API

Amazon API Gateway provides the HTTP interface between the frontend and backend.

It receives frontend requests and invokes the appropriate Lambda integration.

Configuration:

- API name: `student-portal-api`
- API type: REST API
- Stage: `dev`
- Region: `us-east-1`
- Integration: Lambda proxy integration

API endpoint:

https://1xnxqoo2d9.execute-api.us-east-1.amazonaws.com/dev

The API contains two main resources:

`/students`

`/students/{id}`

The following HTTP methods are configured:

| Method | Resource | Operation |
|---|---|---|
| POST | /students | Register a student |
| GET | /students | Retrieve all students |
| GET | /students/{id} | Retrieve a specific student |
| DELETE | /students/{id} | Delete a student |
| OPTIONS | Both resources | Handle CORS preflight |

**Lambda Proxy Integration**

Lambda proxy integration allows API Gateway to pass request information to the Lambda function.

The request includes information such as the HTTP method, resource path, headers, and request body.

Lambda processes the request and returns the response, including the status code, headers, and JSON body.

**CORS Configuration**

Cross-Origin Resource Sharing (CORS) was configured to allow the frontend hosted on CloudFront to communicate with the API Gateway endpoint.

The configuration includes:

- GET
- POST
- DELETE
- OPTIONS

Allowed headers include Content-Type, Authorization, X-Amz-Date, X-Api-Key, and other relevant AWS request headers.

OPTIONS methods handle browser preflight requests.

The API was redeployed to the `dev` stage after CORS configuration changes.

**Why API Gateway?**

API Gateway provides a managed REST API entry point without requiring an API server to run continuously on an EC2 instance.

It integrates directly with Lambda and handles the HTTP-facing side of the application.

### 3.4 AWS Lambda – Backend Processing

AWS Lambda runs the backend application logic.

The function is responsible for receiving API requests, validating data, retrieving database credentials, connecting to MySQL, executing SQL operations, and returning responses.

Configuration:

- Function name: `student-portal-api`
- Runtime: Python 3.15
- Region: `us-east-1`
- Integration: Amazon API Gateway
- VPC: `student-portal-vpc`
- Subnets: Two private subnets
- Security group: `student-portal-lambda-sg`

The backend uses:

- Python for application logic.
- Boto3 for interacting with AWS Secrets Manager.
- PyMySQL for MySQL database connectivity.

**Request processing**

When API Gateway invokes Lambda, the function examines the incoming request and determines which operation needs to be performed.

For example, a POST request to `/students` triggers the student registration logic.

Lambda validates the request data, retrieves the current database credentials from Secrets Manager, establishes a connection to RDS, and executes the appropriate SQL query.

After processing the operation, Lambda returns a structured JSON response.

The database connection is closed in the cleanup logic using a `finally` block.

**Environment variables**

The following environment variables are configured:

| Variable | Purpose |
|---|---|
| DB_HOST | RDS database endpoint |
| DB_PORT | MySQL port 3306 |
| DB_NAME | student_portal |
| DB_SECRET_ARN | ARN of the database credentials secret |

The database password is not hardcoded in the Lambda source code or stored as a normal environment variable.

Instead, Lambda retrieves the current credentials from Secrets Manager.

**Application validation and error handling**

The backend implements:

- JSON request validation.
- Required field validation.
- Duplicate email detection.
- Missing student record handling.
- HTTP status code handling.
- JSON response formatting.
- Database connection cleanup.
- Exception handling.

Examples of responses include:

| HTTP Status | Meaning |
|---|---|
| 200 | Successful retrieval or deletion |
| 201 | Student successfully created |
| 400 | Invalid request |
| 404 | Student record not found |
| 409 | Duplicate email |
| 500 | Internal server error |

**Why Lambda?**

Lambda allows the backend to execute in response to incoming requests without managing a continuously running application server.

It integrates directly with API Gateway and can access private resources inside a VPC when configured with VPC networking.

---

## 4. Database Architecture

### 4.1 Amazon RDS for MySQL

Amazon RDS provides the persistent relational database for the application.

Student information is stored in a MySQL database named:

`student_portal`

Database instance identifier:

`student-portal-mysql`

Configuration:

| Setting | Value |
|---|---|
| Database engine | MySQL |
| Engine version | 8.4.13 |
| Instance class | db.t4g.micro |
| vCPU | 2 |
| RAM | 1 GiB |
| Storage type | gp2 |
| Allocated storage | 20 GiB |
| Database name | student_portal |
| Master username | admin |
| Public accessibility | Disabled |
| Encryption | Enabled |
| Deployment | Single-AZ |

The database is deployed inside the custom VPC and is not publicly accessible.

Lambda connects to the database using its private RDS endpoint.

**Why Amazon RDS?**

RDS provides a managed relational database service.

Instead of manually provisioning an EC2 instance, installing MySQL, managing database storage, and handling database maintenance, RDS manages the underlying database infrastructure.

It also provides integrated backup and recovery functionality.

### 4.2 Database Schema

The application uses a table named `students`.

Database schema:

```sql
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    course VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Column descriptions:

| Column | Type | Description |
|---|---|---|
| id | INT | Auto-increment primary key |
| name | VARCHAR(100) | Student name |
| email | VARCHAR(150) | Unique student email |
| course | VARCHAR(100) | Student course |
| created_at | TIMESTAMP | Record creation timestamp |

The primary key uniquely identifies every student.

The unique constraint on the email column prevents duplicate email addresses from being stored.

The `created_at` column automatically records when a student record is created.

### 4.3 Database Connectivity

Lambda connects to RDS through the VPC's private networking.

The database security group permits inbound traffic on TCP port 3306 only from the Lambda security group.

The database does not require a public IP address or an Internet Gateway for Lambda to communicate with it.

The communication path is:

```text
API Gateway
     |
     v
Lambda
     |
     | TCP 3306
     v
Private RDS MySQL
```

---

## 5. VPC and Network Architecture

A dedicated Amazon VPC was created to isolate the backend networking environment.

VPC configuration:

| Setting | Value |
|---|---|
| VPC name | student-portal-vpc |
| CIDR | 10.0.0.0/16 |
| Region | us-east-1 |
| DNS resolution | Enabled |
| DNS hostnames | Enabled |

### 5.1 Private Subnets

Two private subnets were created in separate Availability Zones.

| Subnet | CIDR | Availability Zone |
|---|---|---|
| student-portal-private-subnet-1 | 10.0.1.0/24 | us-east-1a |
| student-portal-private-subnet-2 | 10.0.2.0/24 | us-east-1b |

These subnets are used for Lambda VPC networking and the Secrets Manager interface endpoint.

Both subnets are also included in the RDS DB subnet group.

**Why two private subnets?**

RDS DB subnet groups must cover at least two Availability Zones in the Region.

Creating subnets in separate AZs also provides networking flexibility for future deployments and services that require multiple AZs.

However, having two subnets does not automatically provide database high availability.

The actual RDS instance remains Single-AZ in `us-east-1a`.

### 5.2 Route Table

A private route table was configured for the private subnets.

It contains the local VPC route that allows resources inside the VPC to communicate using private IP addresses.

No Internet Gateway or NAT Gateway was configured.

The application does not require a NAT Gateway for its current Lambda-to-RDS and Lambda-to-Secrets-Manager communication paths.

### 5.3 Why No NAT Gateway?

A NAT Gateway is commonly used when resources in private subnets need to initiate connections to the public internet.

For example, a private EC2 instance may need internet access to download operating system updates or application packages.

In this project, Lambda needs to access RDS and Secrets Manager.

RDS is already inside the VPC, so Lambda can communicate with it directly.

Secrets Manager is accessed using a private interface VPC endpoint.

Therefore, a NAT Gateway was not required for these specific application requirements.

---

## 6. Security Groups and Network Access Control

Separate security groups were created to control communication between application components.

### 6.1 Lambda Security Group

Name:

`student-portal-lambda-sg`

Configuration:

- No inbound rules.
- Default outbound traffic permitted.

Lambda does not require inbound connections from other resources because API Gateway invokes the Lambda function through the AWS service integration.

### 6.2 RDS Security Group

Name:

`student-portal-rds-sg`

Inbound rule:

| Protocol | Port | Source |
|---|---|---|
| TCP | 3306 | student-portal-lambda-sg |

This allows database traffic only from resources associated with the Lambda security group.

The database is not exposed to unrestricted network access.

### 6.3 VPC Endpoint Security Group

Name:

`student-portal-vpce-sg`

Inbound rule:

| Protocol | Port | Source |
|---|---|---|
| TCP | 443 | student-portal-lambda-sg |

This permits Lambda to establish HTTPS connections to the Secrets Manager interface endpoint.

### 6.4 Why Separate Security Groups?

Using separate security groups creates clear network access boundaries.

Lambda can communicate with RDS on the MySQL port and with the Secrets Manager endpoint on HTTPS.

The RDS instance does not need to accept connections from arbitrary IP addresses or every resource in the VPC.

Security group references also avoid depending on fixed Lambda IP addresses, which can change.

---

## 7. AWS Secrets Manager and Credential Rotation

### 7.1 Why Secrets Manager?

Database credentials are sensitive information.

Hardcoding a database username and password in application code creates security and maintenance problems.

AWS Secrets Manager was used to store database credentials centrally and allow Lambda to retrieve them when needed.

The RDS database credentials are managed through an RDS-generated Secrets Manager secret.

Lambda uses the secret ARN configured in its environment variables to retrieve the credentials.

### 7.2 Lambda Integration

The Lambda function uses Boto3 to communicate with Secrets Manager.

The general process is:

1. Lambda receives an application request.
2. Lambda reads the configured secret ARN.
3. Boto3 calls the Secrets Manager API.
4. Secrets Manager returns the current secret value to the authorized Lambda execution role.
5. Lambda extracts the database username and password.
6. PyMySQL uses the credentials to establish the database connection.

This allows the backend to retrieve the current database credentials instead of relying on a hardcoded password.

### 7.3 Automatic Rotation

Automatic database credential rotation was enabled with a daily rotation interval.

The secret was also manually rotated successfully during implementation.

Rotation changes the database credentials and updates the corresponding secret so that authorized applications can retrieve the current values.

Lambda retrieves credentials dynamically from Secrets Manager, allowing it to use the current secret when establishing a new database connection.

### 7.4 IAM Permissions

The Lambda execution role includes permissions for:

- CloudWatch logging through `AWSLambdaBasicExecutionRole`.
- VPC networking through `AWSLambdaVPCAccessExecutionRole`.
- Retrieving the specific database secret through a restricted inline IAM policy.

The custom secret-access permission uses:

`secretsmanager:GetSecretValue`

The permission is restricted to the actual RDS secret ARN rather than granting unrestricted access to all secrets.

---

## 8. AWS PrivateLink and Interface VPC Endpoint

One of the important networking components in this project is the Secrets Manager interface VPC endpoint.

### 8.1 Why Was an Endpoint Required?

Lambda is configured inside private subnets.

The VPC does not have a NAT Gateway or Internet Gateway.

Amazon RDS is already inside the VPC, so Lambda can communicate with it directly using private networking.

However, AWS Secrets Manager is a regional AWS service outside the VPC.

Lambda still needs to communicate with Secrets Manager to retrieve the database credentials.

Without an appropriate network path, Lambda in these private subnets would not be able to reach the public Secrets Manager service endpoint.

To solve this, an interface VPC endpoint was created.

### 8.2 Endpoint Configuration

| Setting | Configuration |
|---|---|
| Endpoint name | student-portal-secretsmanager-endpoint |
| Endpoint type | Interface |
| Service | com.amazonaws.us-east-1.secretsmanager |
| VPC | student-portal-vpc |
| Subnets | Both private subnets |
| Security group | student-portal-vpce-sg |
| Private DNS | Enabled |

### 8.3 How the Endpoint Works

AWS PrivateLink allows private communication between resources in a VPC and supported AWS services.

The interface endpoint creates endpoint network interfaces in the selected subnets.

These network interfaces have private IP addresses.

With Private DNS enabled, the standard Secrets Manager regional hostname resolves to the private endpoint addresses from within the VPC.

Therefore, Lambda can use the normal Boto3 Secrets Manager API without manually changing the service URL.

The communication path is:

```text
Lambda
   |
   | HTTPS TCP 443
   v
Interface VPC Endpoint
   |
   v
AWS PrivateLink
   |
   v
AWS Secrets Manager
```

### 8.4 Why Was an Endpoint Not Required for RDS?

This is an important distinction.

RDS is already deployed inside the same VPC.

Lambda connects directly to the RDS private endpoint over TCP 3306.

The interface endpoint is required for private access to the regional Secrets Manager service, not for ordinary database connectivity.

---

## 9. IAM and Application Security

IAM controls which AWS resources and services the application components can access.

The Lambda execution role provides the permissions required by the backend.

The project uses:

- Lambda execution roles.
- Restricted Secrets Manager permissions.
- VPC networking permissions.
- CloudWatch logging permissions.

Additional security measures include:

- S3 Block Public Access enabled.
- CloudFront OAC configured.
- S3 bucket policy restricted to the designated CloudFront distribution.
- RDS public accessibility disabled.
- Database security group restricted to Lambda.
- VPC endpoint security group restricted to Lambda.
- Database credentials stored in Secrets Manager.
- Dynamic secret retrieval instead of hardcoded database passwords.
- Encryption enabled for RDS storage.

These controls establish separate access boundaries for frontend delivery, backend execution, database connectivity, and credential retrieval.

---

## 10. Automated Database Backups and Disaster Recovery

Database recovery was implemented as an additional feature to protect student records against accidental data loss or database failures.

Amazon RDS automated backups were enabled for the original database.

### 10.1 Automated Backup Configuration

| Setting | Configuration |
|---|---|
| Backup type | RDS automated backups |
| Retention period | 7 days |
| Backup window | No preference |
| Backup replication | Not enabled |
| Database engine | MySQL |

Automated backups provide a rolling backup period and support Point-in-Time Recovery.

RDS also captures transaction log information to support recovery to a selected point within the available retention window.

### 10.2 What is Point-in-Time Recovery?

Point-in-Time Recovery allows an RDS database to be restored to a specific point in time within its available recovery window.

For example, if a student record is accidentally deleted, a restored database can be created at a point before that deletion, provided the requested time is within the available recovery window.

This is useful for recovering from:

- Accidental data deletion.
- Incorrect database modifications.
- Application errors that modify stored records.
- Other situations requiring recovery to an earlier database state.

### 10.3 Practical PITR Restoration Test

A real recovery exercise was performed to verify the backup configuration.

The original database was:

`student-portal-mysql`

A separate restored database was created:

`student-portal-pitr-test`

The restoration used the latest available restorable time.

After the restored database became available, its endpoint was configured temporarily in the Lambda `DB_HOST` environment variable.

The application API was then used to retrieve student records from the restored database.

The GET `/students` endpoint successfully returned three student records.

This verified that:

1. Automated backups were available.
2. RDS successfully restored the database.
3. Lambda could connect to the restored RDS instance.
4. API Gateway could invoke the existing backend.
5. The restored database contained the expected student records.

After testing, Lambda was switched back to the original RDS endpoint.

The temporary restored database was used for recovery validation and was not intended to replace the original database.

### 10.4 Manual Snapshots vs Automated Backups

Although both provide database recovery options, they serve different purposes.

**Automated backups:**
- Managed automatically by RDS.
- Support Point-in-Time Recovery.
- Retained according to the configured backup retention period.

**Manual snapshots:**
- Created explicitly by the user.
- Useful before important database changes.
- Retained until manually deleted.

Automated backups were selected as the primary routine recovery mechanism for this project.

---

## 11. End-to-End Request Lifecycle

Understanding how the different AWS services work together is an important part of this project.

Consider a user registering a new student.

### Step 1: User accesses the application

The user opens the CloudFront distribution URL in a browser.

CloudFront serves the frontend files from the private S3 bucket using OAC.

### Step 2: Frontend submits the registration

The user enters student information and submits the registration form.

JavaScript validates the frontend interaction and sends a POST request to API Gateway.

### Step 3: API Gateway receives the request

API Gateway identifies the requested resource and HTTP method.

It invokes the configured Lambda function using Lambda proxy integration.

### Step 4: Lambda processes the request

Lambda extracts the JSON request body and validates the student information.

If required fields are missing or invalid, the backend returns an appropriate error response.

### Step 5: Lambda retrieves database credentials

Lambda uses Boto3 to retrieve the database secret from AWS Secrets Manager.

Because the function is configured inside private subnets, the request reaches Secrets Manager through the interface VPC endpoint.

### Step 6: Lambda connects to RDS

Lambda uses the retrieved credentials to establish a MySQL connection to the private RDS endpoint.

The connection uses TCP port 3306.

The RDS security group permits the connection because its inbound rule references the Lambda security group.

### Step 7: Database operation executes

Lambda executes an SQL INSERT statement to store the new student record.

The database enforces its primary key and unique email constraints.

### Step 8: Response returns to the frontend

Lambda returns the result as a JSON response.

API Gateway passes the response to the browser.

The frontend processes the response and updates the application interface.

The same general flow applies to retrieving and deleting student records, with the corresponding SQL operations.

---

## 12. Troubleshooting and Problems Solved

The project involved practical troubleshooting across multiple AWS services.

### CloudFront account verification

During CloudFront distribution creation, the account initially encountered an account verification restriction.

AWS Support reviewed the account, escalated the verification request, and confirmed that the restriction had been resolved.

CloudFront distribution creation was subsequently successful.

### CloudFront and S3 AccessDenied

After creating the CloudFront distribution, the frontend initially returned an AccessDenied response.

The issue was related to the CloudFront origin configuration and default root object.

The default root object was configured as `index.html`.

The S3 bucket policy was also corrected to authorize the intended CloudFront distribution through OAC.

S3 Block Public Access was re-enabled after correcting the bucket policy.

The CloudFront frontend then loaded successfully.

### API Gateway CORS

Browser requests initially required proper CORS configuration.

OPTIONS methods and the required response headers were configured for the API resources.

The API was redeployed to the dev stage to apply the changes.

### Lambda and RDS connectivity

Lambda required VPC networking and an appropriate security group configuration to communicate with the private RDS instance.

The database security group was configured to allow MySQL traffic only from the Lambda security group.

### Secrets Manager connectivity

Because the VPC did not have a NAT Gateway or Internet Gateway, private connectivity to Secrets Manager was required.

An interface VPC endpoint was created with Private DNS enabled and a security group allowing HTTPS from Lambda.

### Database credential management

Database credentials were integrated with Secrets Manager.

The Lambda function was configured to retrieve credentials dynamically instead of relying on a hardcoded database password.

Automatic rotation was also configured and tested.

### Database recovery validation

A separate RDS instance was restored through PITR.

Lambda was temporarily redirected to the restored endpoint, and the GET API successfully retrieved the recovered student records.

This confirmed that the recovery workflow was functional.

---

## 13. Technologies and Services

### Cloud Infrastructure

- Amazon Web Services
- Amazon VPC
- Amazon S3
- Amazon CloudFront
- Amazon API Gateway
- AWS Lambda
- Amazon RDS for MySQL

### Networking

- Private Subnets
- Availability Zones
- VPC Route Tables
- Security Groups
- AWS PrivateLink
- Interface VPC Endpoints
- Private DNS

### Security

- AWS IAM
- AWS Secrets Manager
- CloudFront Origin Access Control
- S3 Block Public Access
- RDS Storage Encryption
- Database Credential Rotation

### Backend and Database

- Python
- Boto3
- PyMySQL
- MySQL
- SQL
- HTML
- CSS
- JavaScript

### Backup and Recovery

- Amazon RDS Automated Backups
- Point-in-Time Recovery
- RDS Database Restoration

---

## 14. Architecture Decisions and Trade-offs

This project was designed around practical AWS integration rather than deploying every available service.

### Why serverless instead of EC2?

The frontend is static and the backend processes API requests.

S3, CloudFront, API Gateway, and Lambda provide managed services for these requirements without requiring a continuously running frontend or backend EC2 server.

### Why RDS instead of DynamoDB?

The application uses structured student records and relational database features such as primary keys and unique constraints.

MySQL provides a familiar relational model and allows the backend to perform SQL-based operations.

### Why private RDS?

The database does not need direct public access.

Only the backend requires database connectivity, so RDS was deployed privately and protected by a security group.

### Why Secrets Manager instead of hardcoded credentials?

Secrets Manager centralizes credential storage and supports automatic rotation.

Lambda can retrieve the current credentials when establishing database connections.

### Why an interface VPC endpoint?

Lambda needs to access Secrets Manager while operating in private subnets without a NAT Gateway.

The interface endpoint provides private connectivity through AWS PrivateLink.

### Why two private subnets?

The subnets span two Availability Zones and are included in the RDS DB subnet group.

They also provide multiple subnet locations for Lambda networking and the interface endpoint.

The database itself remains Single-AZ.

---

## 15. Current Architecture Limitations

This is a practical cloud engineering portfolio project, not a production enterprise application.

The following limitations are acknowledged:

1. **Single-AZ RDS:** The database does not have a Multi-AZ standby instance or automatic cross-AZ database failover.
2. **No NAT Gateway:** The VPC does not provide general outbound internet access for private resources.
3. **Direct API access:** The frontend communicates directly with API Gateway rather than routing API traffic through CloudFront.
4. **CORS configuration:** The API currently uses a wildcard allowed origin and could be tightened to the CloudFront application origin.
5. **No WAF:** AWS WAF was not enabled.
6. **No RDS Proxy:** Database connections are handled directly by Lambda.
7. **No cross-region disaster recovery:** Automated backups are maintained in the current Region.
8. **No dedicated production monitoring stack:** Advanced observability and alerting were not included in the current project scope.

These limitations are documented to distinguish the implemented architecture from possible production enhancements.

---

## 16. Key Learning Outcomes

This project provided hands-on experience with:

- Building a working serverless web application on AWS.
- Hosting static frontend files using Amazon S3.
- Configuring CloudFront with Origin Access Control.
- Creating REST API resources and methods using API Gateway.
- Implementing backend logic using Python and AWS Lambda.
- Connecting Lambda to a private MySQL database.
- Designing VPC networking with multiple private subnets.
- Understanding security group references and traffic restrictions.
- Managing database credentials using AWS Secrets Manager.
- Configuring automatic database credential rotation.
- Using AWS PrivateLink and interface VPC endpoints.
- Understanding why private resources need different network access paths.
- Enabling automated RDS backups.
- Performing a real Point-in-Time Recovery restoration.
- Verifying restored database records through the application's API.
- Troubleshooting AWS service integration and configuration issues.

---

## 17. Conclusion

The AWS Serverless Student Management Portal demonstrates how multiple AWS managed services can work together to deliver a functional cloud-hosted application.

The project goes beyond simply hosting a website. It integrates frontend delivery, API management, serverless backend processing, private database connectivity, centralized credential management, network security, and database recovery.

One of the most important implementation exercises was the successful RDS Point-in-Time Recovery test, where a restored database was connected to the existing Lambda backend and student records were successfully retrieved through API Gateway.

The project provided practical experience in designing, deploying, integrating, securing, troubleshooting, and recovering a cloud-based application using AWS.

---

## 18. Screenshots

| | |
| :---: | :---: |
| ![Screenshot 2](images/Screenshot%202027-01-01%20124943.png) | ![Screenshot 3](images/Screenshot%202027-01-01%20125010.png) |
| ![Screenshot 4](images/Screenshot%202027-01-01%20125035.png) | ![Screenshot 5](images/Screenshot%202027-01-01%20125202.png) |
| ![Screenshot 6](images/Screenshot%202027-01-01%20125256.png) | ![Screenshot 7](images/Screenshot%202027-01-01%20125345.png) |
| ![Screenshot 8](images/Screenshot%202027-01-01%20125540.png) | ![Screenshot 9](images/Screenshot%202027-01-01%20125801.png) |
| ![Screenshot 10](images/Screenshot%202027-01-01%20125913.png) | ![Screenshot 11](images/Screenshot%202027-01-01%20133053.png) |
| ![Screenshot 12](images/Screenshot%202027-01-01%20133611.png) | |
