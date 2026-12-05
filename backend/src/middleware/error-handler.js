function errorHandler(error, request, response, next) {
  console.error("Unhandled error:", error.message);

  const statusCode = error.statusCode || 500;

  response.status(statusCode).json({
    error:
      statusCode === 500
        ? "Internal server error"
        : error.message,
  });
}

module.exports = errorHandler;
