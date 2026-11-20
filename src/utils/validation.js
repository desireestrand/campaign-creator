export function getValidatorError(error) {
  return {
    errors: error.issues.map((issue) => [issue.path.join(", "), issue.message]),
  };
}
