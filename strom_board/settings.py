"""strom-board settings.

Everything comes from APIBase (driven by config.toml). Only add what is specific
to this project below; never copy base settings here, so base updates still apply.
"""

from apibase.settings import *  # noqa: F403

INSTALLED_APPS += [  # noqa: F405
    "notes",  # example app - delete it when you add your own
    "boards",
]

ROOT_URLCONF = "strom_board.urls"
WSGI_APPLICATION = "strom_board.wsgi.application"
