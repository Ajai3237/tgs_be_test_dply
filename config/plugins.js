module.exports = ({ env }) => ({
  upload: {
    config: {
      provider: 'cloudinary',
      providerOptions: {
        cloud_name: env('CLOUDINARY_NAME'),
        api_key: env('CLOUDINARY_KEY'),
        api_secret: env('CLOUDINARY_SECRET'),
      },
      actionOptions: {
        upload: {
          // Optional: explicitly allow webp MIME type
          allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
        },
        delete: {},
      },
    },
  },
});
