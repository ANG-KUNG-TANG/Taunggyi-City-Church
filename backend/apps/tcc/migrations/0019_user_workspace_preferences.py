from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("tcc", "0018_securityevent")]
    operations = [
        migrations.AddField(
            model_name="user",
            name="workspace_theme",
            field=models.CharField(
                max_length=6,
                choices=[("light", "Light"), ("dark", "Dark"), ("system", "System")],
                default="light",
            ),
        ),
        migrations.AddField(
            model_name="user",
            name="workspace_density",
            field=models.CharField(
                max_length=11,
                choices=[("compact", "Compact"), ("comfortable", "Comfortable")],
                default="compact",
            ),
        ),
        migrations.AddField(
            model_name="user",
            name="sidebar_collapsed",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="user",
            name="reduce_motion",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="user",
            name="notify_announcements",
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name="user",
            name="notify_activities",
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name="user",
            name="notify_administration",
            field=models.BooleanField(default=False),
        ),
    ]
