-- Prisma/server sessions own these tables and retain access. Supabase's browser
-- Data API roles get no policies: all application access stays in the Nest API.
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'User','Session','Project','CollaborationRequest','Membership','Task',
    'Notification','Milestone','Favorite','ProjectReport','Category','Setting',
    'Activity','Attachment','Comment','ProjectImage','ProjectView',
    'Conversation','DirectMessage','UserBlock','_prisma_migrations'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
  END LOOP;
END $$;
