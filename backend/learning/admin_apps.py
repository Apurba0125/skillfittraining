from django.contrib.admin.apps import AdminConfig


class SkillFitAdminConfig(AdminConfig):
    """The Django admin, with the SkillFit dashboard as its home page."""
    default_site = 'learning.admin_site.SkillFitAdminSite'
