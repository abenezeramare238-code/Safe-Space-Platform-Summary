"""Application settings. Every value comes from the environment (.env)."""

from functools import lru_cache

from cryptography.fernet import Fernet
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: str

    # One key, or several separated by commas (newest first) to rotate keys.
    fernet_key: str
    jwt_secret: str
    # Mixed into every PIN hash, so a stolen database alone is not enough to
    # brute-force six-digit PINs.
    pin_pepper: str

    access_token_minutes: int = 15
    refresh_token_days: int = 7
    cookie_secure: bool = True
    dashboard_origins: str = "http://localhost:3000"
    rate_limit_enabled: bool = True
    seed_demo_data: bool = False

    addis_api_key: str = ""
    addis_base_url: str = "https://api.addisassistant.com"
    addis_timeout_seconds: float = 60.0
    addis_voice_am: str = "am-hamen"
    addis_voice_sid: str = "sid-tigist"

    @field_validator("jwt_secret", "pin_pepper")
    @classmethod
    def _long_enough(cls, value: str) -> str:
        if len(value) < 32:
            raise ValueError("must be at least 32 characters; run scripts/generate_env.py")
        return value

    @field_validator("fernet_key")
    @classmethod
    def _valid_fernet(cls, value: str) -> str:
        keys = [k.strip() for k in value.split(",") if k.strip()]
        if not keys:
            raise ValueError("FERNET_KEY is empty; run scripts/generate_env.py")
        for key in keys:
            Fernet(key)
        return value

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.dashboard_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
