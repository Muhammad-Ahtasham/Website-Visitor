from typing import Any, Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class ApiResponse(BaseModel, Generic[T]):
    success: bool
    statusCode: int
    message: str
    data: T | None = None
    error: str | None = None


def ok(data: Any, message: str = "Success", status_code: int = 200) -> dict:
    return ApiResponse(
        success=True,
        statusCode=status_code,
        message=message,
        data=data,
        error=None,
    ).model_dump()


def fail(message: str, error: str | None = None, status_code: int = 400) -> dict:
    return ApiResponse(
        success=False,
        statusCode=status_code,
        message=message,
        data=None,
        error=error,
    ).model_dump()
