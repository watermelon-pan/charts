cd ./website/build
git init
git remote add origin git@github.com:watermelon-pan/charts.git
git branch -m gh-pages
git add .
git commit -m "update site"
git push origin gh-pages:gh-pages -f