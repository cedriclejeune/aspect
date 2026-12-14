# Tests des règles Firestore

Vérifie `firestore.rules` avec l'émulateur Firebase : MJ de chaque campagne, entrée par jeton d'invitation, un personnage = un compte.

```
cd tests/firestore
npm i firebase@10 firebase-tools@13 @firebase/rules-unit-testing@3
cp ../../firestore.rules . && echo '{"firestore":{"rules":"firestore.rules"}}' > firebase.json
npx firebase emulators:exec --only firestore --project demo-porteurs "node rules.test.mjs"
```
