# Strom Board

- Backend: Django on APIBase (`strom_board/`, apps such as `notes/`). See README.md; base guide in APIBase's `extend_setup.md`.
- Frontend: `frontend/`. **Read `frontend/design.md` and `frontend/CLAUDE.md` before any UI change.**
- Dev: backend `uv run manage.py runserver 0.0.0.0:8001`, frontend `cd frontend && npm run dev` (port 5173, proxies /api).
