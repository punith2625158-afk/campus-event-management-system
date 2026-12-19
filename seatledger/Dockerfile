FROM python:3.12-slim
WORKDIR /app
RUN mkdir /data && chown 10001:10001 /data
COPY ledger.py server.py index.html ./
ENV BIND=0.0.0.0 LEDGER_DB=/data/seats.db
USER 10001:10001
EXPOSE 8080
CMD ["python", "-B", "server.py"]
