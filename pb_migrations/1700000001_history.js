migrate((app) => {
  const c = app.findCollectionByNameOrId("trees");
  c.fields.add(
    new TextField({ name: "previous", max: 12000000, hidden: true }),
  );
  c.fields.add(new BoolField({ name: "canUndo" }));
  app.save(c);
});
