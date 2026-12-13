from .base import *  # noqa: F401, F403

DEBUG = True

ALLOWED_HOSTS = env.list(  # noqa: F405
    "ALLOWED_HOSTS",
    default=["localhost", "127.0.0.1", "0.0.0.0"],
)

# Permissive CORS in local development so Expo Go / emulators can connect easily.
CORS_ALLOW_ALL_ORIGINS = True
