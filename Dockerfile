# ���������� ������ ����� Python
FROM python:3.11-slim

# ������� ���������� ������ ����������
WORKDIR /app

# �������� ���� ������������ � ������������� ��
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt -i https://mirrors.yandex.ru/pypi/simple --trusted-host mirrors.yandex.ru

# �������� ���� ������ � ���������
COPY . .

# ��������� ���� ��� FastAPI
EXPOSE 8000

# ��������� ������ (���������� � main.py ����� ����� backend)
CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]