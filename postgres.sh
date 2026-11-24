docker run -d --name seatlock \
  -e POSTGRES_USER=seatlock \
  -e POSTGRES_PASSWORD=seatlock \
  -p 6767:5432 \
  postgres:19.0-alpine3.24
