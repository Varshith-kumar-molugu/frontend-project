import React, { useMemo, useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { Announcement, AnnouncementAudience, AnnouncementPriority } from '../../types/sms';
import { ConfirmDialog, EmptyState, Modal, StatusText } from '../ui/CommonUI';

export function AnnouncementsModule() {
  const { db, currentUser, publishAnnouncement, deleteAnnouncement } = useSms();
  const canPublish = currentUser?.role === 'ADMIN' || currentUser?.role === 'FACULTY';

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [audienceType, setAudienceType] = useState<AnnouncementAudience>('All');
  const [targetId, setTargetId] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('Normal');
  const [deletingAnn, setDeletingAnn] = useState<Announcement | null>(null);

  const visibleAnnouncements = useMemo(() => {
    if (currentUser?.role !== 'STUDENT' || !currentUser.linkedEntityId) {
      return db.announcements;
    }
    const stu = db.students.find((s) => s.id === currentUser.linkedEntityId);
    const enrolledIds = db.enrollments
      .filter((e) => e.studentId === currentUser.linkedEntityId)
      .map((e) => e.courseId);

    return db.announcements.filter((ann) => {
      if (ann.audienceType === 'All') return true;
      if (ann.audienceType === 'Department') return ann.targetId === stu?.departmentId;
      if (ann.audienceType === 'Course') return ann.targetId ? enrolledIds.includes(ann.targetId) : false;
      return true;
    });
  }, [db.announcements, db.students, db.enrollments, currentUser]);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    publishAnnouncement({
      title: title.trim(),
      content: content.trim(),
      audienceType,
      targetId: audienceType === 'All' ? undefined : targetId || undefined,
      priority,
    });
    setTitle('');
    setContent('');
    setAudienceType('All');
    setTargetId('');
    setPriority('Normal');
    setModalOpen(false);
  };

  const getAudienceLabel = (ann: Announcement) => {
    if (ann.audienceType === 'All') return 'All Institution';
    if (ann.audienceType === 'Department') {
      const dept = db.departments.find((d) => d.id === ann.targetId);
      return `Department · ${dept?.code ?? 'General'}`;
    }
    const crs = db.courses.find((c) => c.id === ann.targetId);
    return `Course · ${crs?.courseCode ?? 'Course'}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Announcements & Notices
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Academic circulars, examination updates, and course-specific bulletins.
          </p>
        </div>
        {canPublish && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Publish Announcement
          </button>
        )}
      </div>

      {visibleAnnouncements.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="w-5 h-5" />}
          title="No announcements published"
          description="Official academic notices and course bulletins will appear here."
          actionLabel={canPublish ? 'Publish Announcement' : undefined}
          onAction={canPublish ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="space-y-4">
          {visibleAnnouncements.map((ann) => {
            const canDelete =
              currentUser?.role === 'ADMIN' || ann.authorId === currentUser?.id;
            const tone =
              ann.priority === 'Urgent'
                ? 'danger'
                : ann.priority === 'Important'
                  ? 'warning'
                  : 'neutral';
            return (
              <article key={ann.id} className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <StatusText tone={tone} label={ann.priority} />
                      <span aria-hidden="true">·</span>
                      <span>{getAudienceLabel(ann)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{new Date(ann.createdAt).toLocaleDateString()}</span>
                    </div>
                    <h2 className="text-base font-display font-semibold text-slate-900">
                      {ann.title}
                    </h2>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeletingAnn(ann)}
                      aria-label={`Delete ${ann.title}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">{ann.content}</p>
                <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500">
                  Posted by <span className="font-medium text-slate-800">{ann.authorName}</span> ({ann.authorRole})
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Publish Announcement"
      >
        <form onSubmit={handlePublish} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Midterm Schedule Adjustment"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Audience</label>
              <select
                value={audienceType}
                onChange={(e) => {
                  const next = e.target.value as AnnouncementAudience;
                  setAudienceType(next);
                  if (next === 'Department') setTargetId(db.departments[0]?.id ?? '');
                  else if (next === 'Course') setTargetId(db.courses[0]?.id ?? '');
                  else setTargetId('');
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="All">All Users</option>
                <option value="Department">Specific Department</option>
                <option value="Course">Specific Course</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="Normal">Normal</option>
                <option value="Important">Important</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>

          {audienceType === 'Department' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Department</label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {db.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} · {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {audienceType === 'Course' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Course</label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {db.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.courseCode} · {c.courseName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Message *</label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write the full announcement details..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg"
            >
              Publish Notice
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingAnn)}
        title="Delete Announcement"
        message={`Remove "${deletingAnn?.title ?? ''}" from the notice board?`}
        onCancel={() => setDeletingAnn(null)}
        onConfirm={() => {
          if (deletingAnn) deleteAnnouncement(deletingAnn.id);
          setDeletingAnn(null);
        }}
      />
    </div>
  );
}
