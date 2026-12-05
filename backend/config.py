from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path
from pydantic import BaseModel, Field


BASE_DIR = Path(__file__).resolve().parent

class AuthJWT(BaseModel):
    private_key_path: Path = BASE_DIR / "infrastructure" / "security" / "certs" / "jwt-private.pem"
    public_key_path: Path = BASE_DIR / "infrastructure" / "security" / "certs" / "jwt-public.pem"
    algorithm: str = 'RS256'
    access_token_expire_minutes: int = 24*60
    access_service_token_expire_days: int = 30
    refresh_token_expire_days: int = 30

class Settings(BaseSettings):
    OAUTH_MICROSOFT_CLIENT_ID: str
    OAUTH_MICROSOFT_CLIENT_SECRET: str
    DATABASE_URL: str
    oauth_microsoft_redirect_url: str
    oauth_microsoft_authority: str
    oauth_microsoft_auth_base_url: str
    oauth_microsoft_token_url: str
    oauth_microsoft_me_url: str
    token_encryption_key: str
    auth_jwt: AuthJWT = AuthJWT()
    OAUTH_MICROSOFT_REDIRECT_URL: str
    OAUTH_MICROSOFT_AUTHORITY: str
    OAUTH_MICROSOFT_AUTH_BASE_URL: str
    OAUTH_MICROSOFT_TOKEN_URL: str
    OAUTH_MICROSOFT_ME_URL: str
    TOKEN_ENCRYPTION_KEY: str
    REDIS_URL: str
    FRONTEND_URL: str
    OAUTH_MICROSOFT_EVENTS_URL: str
    OAUTH_MICROSOFT_CALENDAR_VIEW_URL: str
    AI_MODEL: str
    GROQ_API_KEY: str
    GROQ_REQUEST_URL: str
    BACKEND_URL: str
    BOT_TOKEN: str
    SERVICE_BOT_SECRET: str
    S3_ENDPOINT_URL: str
    AWS_ACCESS_KEY_ID: str
    AWS_SECRET_ACCESS_KEY: str
    S3_BUCKET: str
    AWS_DEFAULT_REGION: str
    REASONING_EFFORT: str
    MAX_COMPLETION_TOKENS: int
    AI_GENERATION_TTL_SECONDS: int = Field(default=120, gt=0)
    AI_SUMMARY_TRIGGER_TOKENS: int = Field(default=3000, gt=0)
    AI_SUMMARY_KEEP_PAIRS: int = Field(default=2, ge=0)
    TEAMPROJECT_TOKEN_URL: str

    model_config = SettingsConfigDict(env_file= BASE_DIR / '.env')


settings = Settings()
