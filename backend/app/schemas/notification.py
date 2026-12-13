from typing import Literal

from pydantic import BaseModel, ConfigDict


NotificationCategory = Literal[
    "new_project_member",
    "task_status_changed",
    "task_deadline_soon",
]


class NotificationPreferencesUpdate(BaseModel):
    new_project_member: bool | None = None
    task_status_changed: bool | None = None
    task_deadline_soon: bool | None = None

    model_config = ConfigDict(extra="forbid")
