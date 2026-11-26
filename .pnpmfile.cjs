module.exports = {
  hooks: {
    readPackage(pkg) {
      if (pkg.name === 'typeorm') {
        delete pkg.peerDependencies?.['ts-node'];
        delete pkg.peerDependenciesMeta?.['ts-node'];
      }
      return pkg;
    },
  },
};
