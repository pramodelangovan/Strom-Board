# strom-board

Built on [APIBase](https://github.com/) (Django + Django Ninja).

```bash
cp config.toml config.local.toml   # optional; config.toml is gitignored
uv sync                            # add --extra postgres / --extra mysql as needed
uv run manage.py makemigrations notes
uv run manage.py migrate
uv run manage.py create_default_admin
uv run manage.py runserver
```

- Admin: http://localhost:8000/admin/
- API docs: http://localhost:8000/api/docs

## Updating the base

```bash
uv lock --upgrade-package apibase
uv sync
uv run manage.py migrate
```

Your code lives in your own apps (like `notes/`) and `strom_board/settings.py`,
so base updates never overwrite it.