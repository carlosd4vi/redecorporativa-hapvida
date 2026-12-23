import time
from collections import defaultdict, deque
from threading import Lock
from fastapi import HTTPException, status

_lock = Lock()
# Chave: (user_id, scope) -> deque de timestamps dos últimos envios
_history: dict[tuple[str, str], deque[float]] = defaultdict(deque)
# Chave: (user_id, scope) -> timestamp de liberação do bloqueio
_blocked_until: dict[tuple[str, str], float] = {}

COOLDOWN_SECONDS = 5 * 60  # 5 minutos


def _format_remaining(seconds: int) -> str:
    mins, secs = divmod(max(1, seconds), 60)
    if mins > 0 and secs > 0:
        return f"{mins}m {secs}s"
    if mins > 0:
        return f"{mins} min"
    return f"{secs}s"


def check_rate_limit(
    user_id: str,
    scope: str,
    max_requests: int,
    window_seconds: int,
    cooldown_seconds: int = COOLDOWN_SECONDS,
) -> tuple[bool, int]:
    """
    Retorna (permitido, segundos_restantes).
    Independente do banco: apagar comentário/mensagem NÃO zera o contador.
    """
    now = time.time()
    key = (str(user_id), scope)

    with _lock:
        # 1. Já está em castigo de 5 minutos?
        until = _blocked_until.get(key, 0.0)
        if now < until:
            return False, int(until - now) + 1

        # 2. Remove envios mais antigos que a janela
        timestamps = _history[key]
        while timestamps and (now - timestamps[0]) > window_seconds:
            timestamps.popleft()

        # 3. Estourou o limite -> aplica bloqueio de 5 minutos
        if len(timestamps) >= max_requests:
            _blocked_until[key] = now + cooldown_seconds
            timestamps.clear()
            return False, cooldown_seconds

        # 4. Registra o envio atual
        timestamps.append(now)
        return True, 0


def enforce_rate_limit(
    user_id: str,
    scope: str,
    max_requests: int,
    window_seconds: int,
    label: str = "mensagens",
) -> None:
    allowed, remaining = check_rate_limit(
        user_id=user_id,
        scope=scope,
        max_requests=max_requests,
        window_seconds=window_seconds,
    )
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"Muitas {label} enviadas em sequência. "
                f"Aguarde {_format_remaining(remaining)} para enviar novamente."
            ),
        )