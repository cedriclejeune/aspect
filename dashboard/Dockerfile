FROM python:3.12-slim
WORKDIR /app
COPY server.py milestones.json ./
COPY static ./static
EXPOSE 8088
CMD ["python", "-u", "server.py"]
