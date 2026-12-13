import os
from pathlib import Path

import environ
from django.core.asgi import get_asgi_application

base_dir = Path(__file__).resolve().parent.parent
env_file = base_dir / ".env"
if env_file.exists():
    environ.Env.read_env(env_file)

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.prod")

application = get_asgi_application()
