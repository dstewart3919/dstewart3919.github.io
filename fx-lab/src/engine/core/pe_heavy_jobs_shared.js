/* =====================================================================
   Predator Engine · core · constants, shader text and helpers of pe_heavy_jobs.js that other systems use (core/pe_heavy_jobs_shared.js). v192.
   No system in here: using these does not bring the system with it. Built just before pe_heavy_jobs.js.
   ===================================================================== */
const GE_JOB_BUSY = ['Queue by priority (placeholders until ready)', 'Main thread when busy (as before)'];
const GE_JOB_WHERE = ['Worker thread', 'Main thread (as before)'], GE_JOB_STREAM = ['Priority queue (nearest first, cancelled on leave)', 'As before (two at a time on an idle thread)'];
