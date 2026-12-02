# Architecture rules

- Use the existing equipment status for reversible deactivation and centralize meter-alert eligibility in equipment-activity; this preserves history and existing release-status automation.
- Centralize dashboard availability in equipment-activity and apply open/in-progress urgent OS blocks separately from inactivity; unused assets must not be mistaken for maintenance downtime.
- Public maintenance submissions use an equipment-scoped QR client for both immediate sends and queued retries; signed-in submissions retain tenant authorization.