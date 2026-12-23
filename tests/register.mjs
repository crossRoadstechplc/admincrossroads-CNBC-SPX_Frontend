// Lets Node resolve the app's extensionless TypeScript imports.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    if (!context.parentURL?.includes('/node_modules/') && /^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier)) {
      try {
        return next(`${specifier}.ts`, context);
      } catch {
        return next(`${specifier}/index.ts`, context);
      }
    }
    return next(specifier, context);
  },
});
