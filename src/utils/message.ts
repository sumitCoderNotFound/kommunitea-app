/**
 * Robustly decide whether a message belongs to the current user.
 *
 * Backend serializers are inconsistent about the `id` type: the logged-in user
 * (`UserSerializer`) sends `id` as a number, while a message's `sender`
 * (`AuthorSerializer`) sends `id` as a string. A strict `===` therefore fails
 * ("5" === 5 is false). We coerce both sides to strings and check every field
 * name the backend/frontend might use.
 */
export function isMyMessage(message: any, currentUser: { id?: string | number } | null | undefined): boolean {
  if (!message || !currentUser || currentUser.id == null) return false;
  const me = String(currentUser.id);
  const candidates = [
    message.senderId,
    message.userId,
    message.createdBy,
    message.sender?.id,
    message.user?.id,
  ];
  return candidates.some((c) => c != null && String(c) === me);
}
