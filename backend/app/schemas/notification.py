from typing import Literal

from pydantic import BaseModel, ConfigDict


NotificationCategory = Literal[
    "new_project_member",
    "task_status_changed",
    "task_deadline_soon",
    "task_deadline_week_before",
    "task_deadline_three_days_before",
]


class NotificationPreferencesUpdate(BaseModel):
    new_project_member: bool | None = None
    task_status_changed: bool | None = None
    task_deadline_soon: bool | None = None
    task_deadline_week_before: bool | None = None
    task_deadline_three_days_before: bool | None = None

    model_config = ConfigDict(extra="forbid")
