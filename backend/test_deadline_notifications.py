import datetime

from app.db.crud import deadline_reminder_categories
from app.schemas.notification import NotificationPreferencesUpdate


def test_deadline_reminder_categories_use_separate_one_week_and_three_day_windows():
    now = datetime.datetime(2026, 12, 20, 12)

    assert deadline_reminder_categories(
        now + datetime.timedelta(days=6, hours=12),
        now,
    ) == [
        (
            "task_deadline_week_before",
            "Task deadline in about one week",
            "about one week",
        )
    ]
    assert deadline_reminder_categories(
        now + datetime.timedelta(days=2, hours=12),
        now,
    ) == [
        (
            "task_deadline_three_days_before",
            "Task deadline in about three days",
            "about three days",
        )
    ]


def test_deadline_reminder_categories_keep_final_day_reminder_and_skip_other_dates():
    now = datetime.datetime(2026, 12, 20, 12)

    assert deadline_reminder_categories(
        now + datetime.timedelta(hours=12),
        now,
    ) == [
        (
            "task_deadline_soon",
            "Task deadline coming up",
            "24 hours",
        )
    ]
    assert deadline_reminder_categories(
        now + datetime.timedelta(days=4),
        now,
    ) == []
    assert deadline_reminder_categories(
        now - datetime.timedelta(minutes=1),
        now,
    ) == []


def test_deadline_reminder_preference_flags_suppress_their_own_reminder_only():
    now = datetime.datetime(2026, 12, 20, 12)

    assert deadline_reminder_categories(
        now + datetime.timedelta(days=6, hours=12),
        now,
        {"task_deadline_week_before": False},
    ) == []
    assert deadline_reminder_categories(
        now + datetime.timedelta(days=2, hours=12),
        now,
        {"task_deadline_week_before": False, "task_deadline_three_days_before": True},
    ) == [
        (
            "task_deadline_three_days_before",
            "Task deadline in about three days",
            "about three days",
        )
    ]


def test_deadline_reminder_preference_flags_can_be_updated_independently():
    preferences = NotificationPreferencesUpdate(
        task_deadline_week_before=False,
        task_deadline_three_days_before=True,
    )

    assert preferences.model_dump(exclude_unset=True) == {
        "task_deadline_week_before": False,
        "task_deadline_three_days_before": True,
    }
