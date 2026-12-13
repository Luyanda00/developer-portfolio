from secrets import compare_digest
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import BaseModel, Field


router = APIRouter(prefix="/api/editor")
basic_auth = HTTPBasic(auto_error=False)
safe_methods = {"GET", "HEAD", "OPTIONS"}


class EditorLogin(BaseModel):
    username: str = Field(max_length=100)
    password: str = Field(max_length=1024)


def check_credentials(request: Request, username: str, password: str):
    user_matches = compare_digest(username.encode("utf-8"), b"editor")
    password_matches = compare_digest(password.encode("utf-8"), request.app.state.editor_password)
    return user_matches and password_matches


def require_editor_intent(request: Request):
    # Browsers cannot send this custom header across origins without a CORS preflight.
    if request.headers.get("X-Portfolio-Editor") != "1":
        raise HTTPException(403, "Editor request required")


def require_editor(
    request: Request,
    credentials: Annotated[HTTPBasicCredentials | None, Depends(basic_auth)] = None,
) -> str:
    if request.session.get("editor") is True:
        if request.method not in safe_methods:
            require_editor_intent(request)
        return "editor"
    if credentials and check_credentials(request, credentials.username, credentials.password):
        # Keep authenticated CLI callers working while guarding browser mutations.
        if request.method not in safe_methods and (
            "origin" in request.headers or "sec-fetch-site" in request.headers
        ):
            require_editor_intent(request)
        return "editor"
    raise HTTPException(401, "Sign in as editor")


@router.post("/session")
def sign_in(login: EditorLogin, request: Request):
    require_editor_intent(request)
    if not check_credentials(request, login.username, login.password):
        raise HTTPException(401, "Incorrect editor username or password")
    request.session.clear()
    request.session["editor"] = True
    return {"username": "editor"}


@router.get("/me")
def editor_profile(username: Annotated[str, Depends(require_editor)]):
    return {"username": username}


@router.delete("/session", dependencies=[Depends(require_editor)])
def sign_out(request: Request):
    request.session.clear()
    return {"signed_out": True}
