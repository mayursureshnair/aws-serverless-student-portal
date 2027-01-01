import json
import os
import boto3
import pymysql

secrets_client = boto3.client("secretsmanager")


def get_db_credentials():
    response = secrets_client.get_secret_value(
        SecretId=os.environ["DB_SECRET_ARN"]
    )
    return json.loads(response["SecretString"])


def get_connection():
    credentials = get_db_credentials()

    return pymysql.connect(
        host=os.environ["DB_HOST"],
        user=credentials["username"],
        password=credentials["password"],
        database=os.environ["DB_NAME"],
        port=int(os.environ["DB_PORT"]),
        connect_timeout=5,
        cursorclass=pymysql.cursors.DictCursor
    )


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": (
                "Content-Type,X-Amz-Date,Authorization,"
                "X-Api-Key,X-Amz-Security-Token"
            ),
            "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS"
        },
        "body": json.dumps(body, default=str)
    }


def lambda_handler(event, context):
    connection = None

    try:
        method = event.get("httpMethod", "")
        path_parameters = event.get("pathParameters") or {}
        student_id = path_parameters.get("id")

        body = {}

        # CREATE STUDENT
        if method == "POST" and not student_id:
            try:
                body = json.loads(event.get("body") or "{}")
            except (json.JSONDecodeError, TypeError):
                return response(400, {"error": "Invalid JSON body"})

            name = body.get("name")
            email = body.get("email")
            course = body.get("course")

            if not all([name, email, course]):
                return response(
                    400,
                    {"error": "name, email and course are required"}
                )

        # VALIDATE HTTP METHOD
        if method not in ("POST", "GET", "DELETE"):
            return response(405, {"error": "Method not allowed"})

        # VALIDATE STUDENT ID
        if student_id:
            try:
                student_id = int(student_id)

                if student_id <= 0:
                    raise ValueError

            except (ValueError, TypeError):
                return response(400, {"error": "Invalid student ID"})

        # CONNECT TO RDS
        connection = get_connection()

        with connection.cursor() as cursor:

            # CREATE STUDENT
            if method == "POST" and not student_id:
                cursor.execute(
                    """
                    INSERT INTO students (name, email, course)
                    VALUES (%s, %s, %s)
                    """,
                    (name, email, course)
                )

                connection.commit()

                return response(
                    201,
                    {
                        "message": "Student registered successfully",
                        "student_id": cursor.lastrowid
                    }
                )

            # GET ALL STUDENTS
            elif method == "GET" and not student_id:
                cursor.execute(
                    "SELECT * FROM students ORDER BY id"
                )

                students = cursor.fetchall()

                return response(200, {"students": students})

            # GET STUDENT BY ID
            elif method == "GET" and student_id:
                cursor.execute(
                    "SELECT * FROM students WHERE id = %s",
                    (student_id,)
                )

                student = cursor.fetchone()

                if not student:
                    return response(404, {"error": "Student not found"})

                return response(200, student)

            # DELETE STUDENT
            elif method == "DELETE" and student_id:
                cursor.execute(
                    "DELETE FROM students WHERE id = %s",
                    (student_id,)
                )

                connection.commit()

                if cursor.rowcount == 0:
                    return response(404, {"error": "Student not found"})

                return response(
                    200,
                    {"message": "Student deleted successfully"}
                )

            return response(404, {"error": "Route not found"})

    except pymysql.err.IntegrityError:
        return response(
            409,
            {"error": "A student with this email already exists"}
        )

    except Exception as e:
        print(f"Application error: {str(e)}")
        return response(500, {"error": "Internal server error"})

    finally:
        if connection:
            connection.close()
