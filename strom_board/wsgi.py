import os
from pathlib import Path

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("APIBASE_PROJECT_DIR", str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "strom_board.settings")
application = get_wsgi_application()
