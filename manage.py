#!/usr/bin/env python
import os
import sys
from pathlib import Path


def main():
    os.environ.setdefault("APIBASE_PROJECT_DIR", str(Path(__file__).resolve().parent))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "strom_board.settings")
    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
