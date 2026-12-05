const { getOpenSearch } = require("../config/opensearch");

async function createSearchUser(userId, username, fullName) {
  const openSearch = getOpenSearch();

  await openSearch.index({
    index: "usuarios",
    id: userId,
    body: {
      username,
      name: fullName
    },
    refresh: true
  });

  return true;
}

module.exports = { createSearchUser };