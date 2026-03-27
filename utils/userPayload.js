function summarizeLinkedUser(user, idField) {
  if (!user) {
    return null;
  }

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    parentId: user.parentId || null,
    childId: user.childId || null,
    managedId: user[idField] || null,
  };
}

function buildUserPayload(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    parentId: user.parentId || null,
    childId: user.childId || null,
    assignedChild: summarizeLinkedUser(user.assignedChild, "childId"),
    assignedParent: summarizeLinkedUser(user.assignedParent, "parentId"),
  };
}

module.exports = { buildUserPayload };
