from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("tcc", "0016_user_personal_information")]
    operations = [
        migrations.AddField(
            model_name="refreshtoken",
            name="browser",
            field=models.CharField(blank=True, default="", max_length=20),
        ),
        migrations.AddField(
            model_name="refreshtoken",
            name="operating_system",
            field=models.CharField(blank=True, default="", max_length=20),
        ),
        migrations.AddField(
            model_name="refreshtoken",
            name="session_started_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
