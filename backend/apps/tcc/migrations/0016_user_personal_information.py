from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("tcc", "0015_profilephoto")]

    operations = [
        migrations.AddField(
            model_name="user",
            name="display_name",
            field=models.CharField(blank=True, default="", max_length=150),
        ),
        migrations.AddField(
            model_name="user",
            name="phone_number",
            field=models.CharField(blank=True, default="", max_length=40),
        ),
        migrations.AddField(
            model_name="user",
            name="biography",
            field=models.CharField(blank=True, default="", max_length=500),
        ),
    ]
