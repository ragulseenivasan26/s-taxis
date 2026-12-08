"""
One-off script to confirm the Supabase connection works end-to-end.
Run from the backend/ folder: python test_supabase.py
Delete this file once it passes — it's not part of the app itself.
"""
from app.core.supabase_client import get_supabase

sb = get_supabase()

print("Checking tables...")
for table in ["profiles", "vehicles", "bookings", "driver_locations"]:
    result = sb.table(table).select("*").execute()
    print(f"  {table}: OK ({len(result.data)} rows)")

print("\nInserting a throwaway test profile...")
test_row = {
    "id": "test-uid-delete-me",
    "full_name": "Test User",
    "phone_number": "+919999999999",
    "role": "passenger",
}
sb.table("profiles").upsert(test_row).execute()
print("  Insert OK.")

print("\nReading it back...")
result = sb.table("profiles").select("*").eq("id", "test-uid-delete-me").execute()
print(f"  Found: {result.data}")

print("\nCleaning up...")
sb.table("profiles").delete().eq("id", "test-uid-delete-me").execute()
print("  Deleted test row.")

print("\nAll checks passed — Supabase is correctly wired up.")