'use strict';

module.exports = {
  admin: {
    type: 'admin',
    routes: [
      {
        method: 'GET',
        path: '/components',
        handler: 'component-preview.find',
        config: {
          policies: [
            {
              name: 'admin::hasPermissions',
              config: {
                actions: ['plugin::content-type-builder.read'],
              },
            },
          ],
        },
      },
      {
        method: 'PUT',
        path: '/components',
        handler: 'component-preview.update',
        config: {
          policies: [
            {
              name: 'admin::hasPermissions',
              config: {
                actions: ['plugin::content-type-builder.read'],
              },
            },
          ],
        },
      },
    ],
  },
};
