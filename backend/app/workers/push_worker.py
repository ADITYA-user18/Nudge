import asyncio
import logging
from app.core.database import SessionLocal
from app.services.push_service import dispatch_due_reminder_pushes

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nudge.worker")


async def run_worker_loop(poll_interval_seconds: int = 30) -> None:
    logger.info("Starting Nudge remote push worker (interval=%ds)", poll_interval_seconds)
    while True:
        db = SessionLocal()
        try:
            count = await dispatch_due_reminder_pushes(db)
            if count > 0:
                logger.info("Dispatched %d remote push notification(s)", count)
        except Exception as exc:
            logger.exception("Error in push worker loop: %s", exc)
        finally:
            db.close()
        await asyncio.sleep(poll_interval_seconds)


if __name__ == "__main__":
    asyncio.run(run_worker_loop())
